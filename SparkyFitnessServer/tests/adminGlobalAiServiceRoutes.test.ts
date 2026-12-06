import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
// @ts-expect-error TS(7016): supertest does not publish declarations in this workspace
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import adminRoutes from '../routes/adminRoutes.js';
import errorHandler from '../middleware/errorHandler.js';
import chatRepository from '../models/chatRepository.js';

const ADMIN_ID = 'admin-1';
const SERVICE_ID = '11111111-1111-4111-8111-111111111111';

vi.mock('../middleware/authMiddleware.js', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.userId = ADMIN_ID;
    next();
  },
  isAdmin: (_req: Request, _res: Response, next: NextFunction) => next(),
}));
vi.mock('../services/authService.js', () => ({
  default: {},
  logAdminAction: vi.fn(),
}));
vi.mock('../models/userRepository.js', () => ({ default: {} }));
vi.mock('../models/chatRepository.js', () => ({
  default: {
    getGlobalAiServiceSettingById: vi.fn(),
    upsertGlobalAiServiceSetting: vi.fn(),
  },
}));
vi.mock('../models/externalProviderRepository.js');
vi.mock('../auth.js', () => ({ auth: { api: {} } }));
vi.mock('../integrations/openfoodfacts/openFoodFactsAuth.js', () => ({
  invalidateOpenFoodFactsSession: vi.fn(),
}));
vi.mock('../config/logging.js', () => ({ log: vi.fn() }));
vi.mock('../utils/adminCheck.js', () => ({
  resolveIsAdmin: vi.fn().mockResolvedValue(true),
  resolveIsAdminByUserId: vi.fn().mockResolvedValue(true),
}));

const app = express();
app.use(express.json());
app.use('/admin', adminRoutes);
app.use(errorHandler);

const baseBody = {
  service_name: 'Shared OpenAI',
  service_type: 'openai',
  model_name: 'gpt-4o-mini',
};

function upsertedSetting() {
  return vi.mocked(chatRepository.upsertGlobalAiServiceSetting).mock
    .calls[0][0];
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(chatRepository.getGlobalAiServiceSettingById).mockResolvedValue({
    id: SERVICE_ID,
    is_active: true,
  });
  vi.mocked(chatRepository.upsertGlobalAiServiceSetting).mockResolvedValue({
    id: SERVICE_ID,
  });
});

describe('PUT /admin/ai-service-settings/global/:id audio input', () => {
  it('saves the audio input switch', async () => {
    const response = await request(app)
      .put(`/admin/ai-service-settings/global/${SERVICE_ID}`)
      .send({ ...baseBody, supports_audio_input: true });

    expect(response.status).toBe(200);
    expect(upsertedSetting()).toEqual(
      expect.objectContaining({ id: SERVICE_ID, supports_audio_input: true })
    );
  });

  it('can switch audio input off again', async () => {
    await request(app)
      .put(`/admin/ai-service-settings/global/${SERVICE_ID}`)
      .send({ ...baseBody, supports_audio_input: false });

    expect(upsertedSetting().supports_audio_input).toBe(false);
  });

  it('leaves the stored value alone when the request does not mention it', async () => {
    await request(app)
      .put(`/admin/ai-service-settings/global/${SERVICE_ID}`)
      .send(baseBody);

    expect(upsertedSetting().supports_audio_input).toBeUndefined();
  });

  it('ignores a value that is not a boolean', async () => {
    await request(app)
      .put(`/admin/ai-service-settings/global/${SERVICE_ID}`)
      .send({ ...baseBody, supports_audio_input: 'yes' });

    expect(upsertedSetting().supports_audio_input).toBeUndefined();
  });
});

describe('POST /admin/ai-service-settings/global audio input', () => {
  it('stores the audio input switch on a new global service', async () => {
    const response = await request(app)
      .post('/admin/ai-service-settings/global')
      .send({ ...baseBody, api_key: 'sk-test', supports_audio_input: true });

    expect(response.status).toBe(201);
    expect(upsertedSetting().supports_audio_input).toBe(true);
  });

  it('defaults to off', async () => {
    await request(app)
      .post('/admin/ai-service-settings/global')
      .send({ ...baseBody, api_key: 'sk-test' });

    expect(upsertedSetting().supports_audio_input).toBe(false);
  });
});
