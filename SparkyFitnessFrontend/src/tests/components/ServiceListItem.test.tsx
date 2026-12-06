import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { AiServiceSettingsResponse } from '@workspace/shared';
import { renderWithClient } from '../test-utils';
import { ServiceListItem } from '@/components/ai/ServiceListItem';
import type { UpdateAiServiceSettingsFormInput } from '@/schemas/form/AiServiceSettings.form.zod';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: jest.fn() }),
}));

const AUDIO_SWITCH_NAME =
  'settings.aiService.globalSettings.supportsAudioInput';

function makeService(
  overrides: Partial<AiServiceSettingsResponse> = {}
): AiServiceSettingsResponse {
  return {
    id: 'service-1',
    service_name: 'Shared OpenAI',
    service_type: 'openai',
    custom_url: null,
    system_prompt: null,
    model_name: 'gpt-6',
    is_active: true,
    is_public: true,
    chat_tool_profile: 'full',
    reasoning_effort: 'high',
    supports_audio_input: true,
    ...overrides,
  };
}

// Mirrors GlobalAISettings: edit state is seeded from the saved service and
// every change from the form is merged into it.
function renderEditing(service: AiServiceSettingsResponse) {
  function Harness() {
    const [editData, setEditData] = useState<UpdateAiServiceSettingsFormInput>({
      service_name: service.service_name,
      service_type: service.service_type,
      api_key: '',
      model_name: service.model_name ?? '',
      showCustomModelInput: false,
      custom_model_name: service.model_name ?? '',
      chat_tool_profile: service.chat_tool_profile ?? 'full',
      reasoning_effort: service.reasoning_effort ?? 'medium',
      supports_audio_input: service.supports_audio_input,
    });

    return (
      <ServiceListItem
        service={service}
        isEditing
        editData={editData}
        onEditDataChange={(data) =>
          setEditData((prev) => ({ ...prev, ...data }))
        }
        onStartEdit={jest.fn()}
        onCancelEdit={jest.fn()}
        onUpdate={jest.fn()}
        onDelete={jest.fn()}
      />
    );
  }

  return renderWithClient(<Harness />);
}

describe('ServiceListItem - edit mode', () => {
  it('shows the audio input switch as on for a service that has it enabled', () => {
    renderEditing(makeService({ supports_audio_input: true }));

    expect(
      screen.getByRole('switch', { name: AUDIO_SWITCH_NAME })
    ).toBeChecked();
  });

  it('shows the audio input switch as off for a service that does not support it', () => {
    renderEditing(makeService({ supports_audio_input: false }));

    expect(
      screen.getByRole('switch', { name: AUDIO_SWITCH_NAME })
    ).not.toBeChecked();
  });

  it('keeps the audio input switch in step with what the user toggles', () => {
    renderEditing(makeService({ supports_audio_input: true }));

    const toggle = screen.getByRole('switch', { name: AUDIO_SWITCH_NAME });
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
  });

  it('shows the saved reasoning effort instead of resetting it to the default', () => {
    renderEditing(makeService({ reasoning_effort: 'high' }));

    expect(
      screen.getByRole('combobox', { name: /reasoningEffort/ })
    ).toHaveTextContent('settings.aiService.reasoningEffort.high');
  });
});
