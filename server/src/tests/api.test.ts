import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import {
  calculateAdherenceScore,
  calculateAtwaterCalories,
  calculateMacroPercentages,
  calculateMifflinStJeorTargets,
  getTodayDateString,
  isAtwaterConsistent,
} from '../utils/nutrition.js';
import { initSocketServer } from '../socket/socketManager.js';

let mongod: MongoMemoryServer;
let server: http.Server;
let baseUrl = '';

async function apiRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
  } = {},
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.cookie ? { Cookie: options.cookie } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const setCookie = res.headers.getSetCookie?.() ?? [];
  const cookiePair = setCookie
    .map((c) => c.split(';')[0])
    .join('; ');
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, data: json, cookie: cookiePair };
}

describe('AetherFuel Backend & Nutritional Guardrails', () => {
  before(async () => {
    const systemBin = 'C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe';
    const fs = await import('node:fs');
    mongod = await MongoMemoryServer.create(
      fs.existsSync(systemBin) ? { binary: { systemBinary: systemBin } } : {},
    );
    await mongoose.connect(mongod.getUri());
    const app = createApp();
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid port');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('enforces Atwater formula and 100%-summing macro percentages', () => {
    const cal = calculateAtwaterCalories(40, 50, 10);
    assert.equal(cal, 450);
    assert.equal(isAtwaterConsistent(451, 40, 50, 10, 2), true);
    assert.equal(isAtwaterConsistent(460, 40, 50, 10, 2), false);

    const pct = calculateMacroPercentages(33.3, 33.3, 14.8);
    assert.equal(pct.proteinPct + pct.carbsPct + pct.fatPct, 100);

    const targets = calculateMifflinStJeorTargets({
      age: 28,
      gender: 'male',
      heightCm: 180,
      weightKg: 80,
      activityLevel: 'moderate',
      fitnessGoal: 'cut',
    });
    assert.ok(targets.dailyTargets.calories >= 1200);
    assert.ok(
      isAtwaterConsistent(
        targets.dailyTargets.calories,
        targets.dailyTargets.protein,
        targets.dailyTargets.carbs,
        targets.dailyTargets.fat,
        2,
      ),
    );
    assert.equal(
      calculateAdherenceScore(targets.dailyTargets, targets.dailyTargets),
      100,
    );
  });

  it('registers trainer & member, validates food Atwater math, logs meals & atomically recalculates NutritionRecord', async () => {
    // 1. Register Trainer
    const trainerRes = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Coach Kai',
        email: 'kai@aetherfuel.io',
        password: 'Password123',
        role: 'trainer',
        biometrics: {
          age: 30,
          gender: 'male',
          heightCm: 180,
          weightKg: 82,
          activityLevel: 'active',
          fitnessGoal: 'maintain',
        },
      },
    });
    assert.equal(trainerRes.status, 201);
    const trainerCookie = trainerRes.cookie;

    // 2. Register Member
    const memberRes = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Mia Chen',
        email: 'mia@aetherfuel.io',
        password: 'Password123',
        role: 'member',
        biometrics: {
          age: 26,
          gender: 'female',
          heightCm: 165,
          weightKg: 60,
          activityLevel: 'moderate',
          fitnessGoal: 'cut',
        },
      },
    });
    assert.equal(memberRes.status, 201);
    const memberCookie = memberRes.cookie;
    const memberId = (memberRes.data.data as { user: { _id: string } }).user._id;

    // 3. Reject inconsistent Atwater food
    const badFood = await apiRequest('/api/foods', {
      method: 'POST',
      cookie: trainerCookie,
      body: {
        name: 'Invalid Macro Bar',
        category: 'Snack',
        servingSizeGrams: 50,
        nutritionPerServing: {
          calories: 500, // mismatched! 20*4 + 20*4 + 5*9 = 205
          protein: 20,
          carbs: 20,
          fat: 5,
          fiber: 3,
        },
        healthScore: 60,
      },
    });
    assert.equal(badFood.status, 400);

    // 4. Create valid Atwater food
    const goodFood = await apiRequest('/api/foods', {
      method: 'POST',
      cookie: trainerCookie,
      body: {
        name: 'Pure Chicken Breast',
        category: 'Lunch',
        servingSizeGrams: 100,
        nutritionPerServing: {
          calories: 151,
          protein: 31,
          carbs: 0,
          fat: 3,
          fiber: 0,
        },
        healthScore: 98,
        tags: ['High-Protein'],
      },
    });
    assert.equal(goodFood.status, 201);
    const foodId = (goodFood.data.data as { _id: string })._id;

    // 5. Reject future-dated meal log
    const futureRes = await apiRequest('/api/meal-logs', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        date: '2099-01-01',
        mealType: 'Lunch',
        foodId,
        grams: 150,
      },
    });
    assert.equal(futureRes.status, 400);

    // 6. Reject zero-gram meal log
    const zeroRes = await apiRequest('/api/meal-logs', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        date: getTodayDateString(),
        mealType: 'Lunch',
        foodId,
        grams: 0,
      },
    });
    assert.equal(zeroRes.status, 400);

    // 7. Create valid meal log (150g => 1.5x serving)
    const today = getTodayDateString();
    const logRes = await apiRequest('/api/meal-logs', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        date: today,
        mealType: 'Lunch',
        foodId,
        grams: 150,
      },
    });
    assert.equal(logRes.status, 201);
    const createdLogId = (
      logRes.data.data as { log: { _id: string }; summary: { record: { totalCalories: number } } }
    ).log._id;
    const totalCalAfterAdd = (
      logRes.data.data as { summary: { record: { totalCalories: number } } }
    ).summary.record.totalCalories;
    // 1.5 * (31p, 0c, 3f) = 46.5p, 0c, 4.5f => 186 + 40.5 = 227 kcal
    assert.equal(totalCalAfterAdd, 227);

    // 8. Trainer assigns diet plan (must reject macroSplit != 100%)
    const badPlan = await apiRequest('/api/diet-plans', {
      method: 'POST',
      cookie: trainerCookie,
      body: {
        title: 'Bad Split Plan',
        memberId,
        goalType: 'cut',
        targetCalories: 1700,
        macroSplit: { proteinPct: 40, carbsPct: 40, fatPct: 40 },
        scheduledMeals: [],
      },
    });
    assert.equal(badPlan.status, 400);

    const goodPlan = await apiRequest('/api/diet-plans', {
      method: 'POST',
      cookie: trainerCookie,
      body: {
        title: 'Cut Protocol',
        memberId,
        goalType: 'cut',
        targetCalories: 1700,
        macroSplit: { proteinPct: 40, carbsPct: 35, fatPct: 25 },
        scheduledMeals: [
          {
            mealType: 'Lunch',
            recommendedFoods: [{ foodId, quantity: 2 }],
          },
        ],
      },
    });
    assert.equal(goodPlan.status, 201);
    const planId = (goodPlan.data.data as { _id: string })._id;

    // Verify trainer diet plan synced member's dailyTargets automatically
    const syncedMe = await apiRequest('/api/auth/me', {
      cookie: memberCookie,
    });
    assert.equal(syncedMe.status, 200);
    const syncedTargets = (
      syncedMe.data.data as { user: { dailyTargets: { calories: number; protein: number } } }
    ).user.dailyTargets;
    assert.ok(Math.abs(syncedTargets.calories - 1700) <= 5);
    assert.equal(syncedTargets.protein, 170); // 40% of 1700 / 4 = 170g

    // 9. Member one-click logs diet plan meal
    const planLogRes = await apiRequest('/api/meal-logs/plan-meal', {
      method: 'POST',
      cookie: memberCookie,
      body: {
        date: today,
        mealType: 'Lunch',
        dietPlanId: planId,
      },
    });
    assert.equal(planLogRes.status, 201);

    // 10. Delete first log and verify atomic recalculation
    const delRes = await apiRequest(`/api/meal-logs/${createdLogId}`, {
      method: 'DELETE',
      cookie: memberCookie,
    });
    assert.equal(delRes.status, 200);
    const calAfterDel = (
      delRes.data.data as { summary: { record: { totalCalories: number } } }
    ).summary.record.totalCalories;
    // Only the 2x plan meal remains: 62p, 0c, 6f => 248 + 54 = 302 kcal
    assert.equal(calAfterDel, 302);

    // 11. Analytics 7-day check
    const analyticsRes = await apiRequest('/api/reports/analytics?days=7', {
      cookie: memberCookie,
    });
    assert.equal(analyticsRes.status, 200);
    const series = (analyticsRes.data.data as { series: unknown[] }).series;
    assert.equal(series.length, 7);

    // 12. Trainer updates member check-in weight & recalculates targets
    const checkInRes = await apiRequest(`/api/users/members/${memberId}/targets`, {
      method: 'PATCH',
      cookie: trainerCookie,
      body: {
        weightKg: 58,
        fitnessGoal: 'maintain',
        recalculateTargets: true,
      },
    });
    assert.equal(checkInRes.status, 200);
    const updatedBio = (
      checkInRes.data.data as { biometrics: { weightKg: number; fitnessGoal: string } }
    ).biometrics;
    assert.equal(updatedBio.weightKg, 58);
    assert.equal(updatedBio.fitnessGoal, 'maintain');

    // 13. Live chat feedback: add, delete single message, and clear chat
    const msgRes = await apiRequest(`/api/diet-plans/${planId}/feedback`, {
      method: 'POST',
      cookie: trainerCookie,
      body: { message: 'Hit 170g protein today!' },
    });
    assert.equal(msgRes.status, 201);
    const msgId = (msgRes.data.data as { _id: string })._id;

    const delMsgRes = await apiRequest(
      `/api/diet-plans/${planId}/feedback/${msgId}`,
      {
        method: 'DELETE',
        cookie: trainerCookie,
      },
    );
    assert.equal(delMsgRes.status, 200);

    await apiRequest(`/api/diet-plans/${planId}/feedback`, {
      method: 'POST',
      cookie: memberCookie,
      body: { message: 'Done!' },
    });

    const clearChatRes = await apiRequest(`/api/diet-plans/${planId}/feedback`, {
      method: 'DELETE',
      cookie: memberCookie,
    });
    assert.equal(clearChatRes.status, 200);

    const plansAfterClear = await apiRequest('/api/diet-plans', {
      cookie: memberCookie,
    });
    const clearedPlan = (
      plansAfterClear.data.data as Array<{
        _id: string;
        feedbackMessages: unknown[];
      }>
    ).find((p) => p._id === planId);
    assert.equal(clearedPlan?.feedbackMessages.length, 0);

    // 14. Direct Trainer <-> Member Chat API (/api/chat/:partnerId)
    const chatSend = await apiRequest(`/api/chat/${memberId}`, {
      method: 'POST',
      cookie: trainerCookie,
      body: { message: 'How did your squat session feel?' },
    });
    assert.equal(chatSend.status, 201);
    const chatMsgId = (chatSend.data.data as { _id: string })._id;

    const trainerId = (
      trainerRes.data.data as { user: { _id: string } }
    ).user._id;
    const chatListMember = await apiRequest(`/api/chat/${trainerId}`, {
      cookie: memberCookie,
    });
    assert.equal(chatListMember.status, 200);
    assert.equal((chatListMember.data.data as unknown[]).length, 1);

    const chatReply = await apiRequest(`/api/chat/${trainerId}`, {
      method: 'POST',
      cookie: memberCookie,
      body: { message: 'Felt super strong today!' },
    });
    assert.equal(chatReply.status, 201);

    const chatDelOne = await apiRequest(
      `/api/chat/${memberId}/${chatMsgId}`,
      { method: 'DELETE', cookie: trainerCookie },
    );
    assert.equal(chatDelOne.status, 200);

    const chatClear = await apiRequest(`/api/chat/${trainerId}`, {
      method: 'DELETE',
      cookie: memberCookie,
    });
    assert.equal(chatClear.status, 200);

    const chatAfterClear = await apiRequest(`/api/chat/${memberId}`, {
      cookie: trainerCookie,
    });
    assert.equal((chatAfterClear.data.data as unknown[]).length, 0);
  });
});
