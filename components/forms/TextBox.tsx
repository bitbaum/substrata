'use client';

import { useState } from 'react';
import { DictationField, type DictationFieldProps } from '@bitbaum/chatkit/react';

/**
 * Every place a person types words in substrata, outside a conversation: one
 * chatkit `DictationField` with the microphone on the app's own
 * `/api/transcribe` (which transcribes and returns the words, nothing kept).
 *
 * Two shapes, the same box:
 * - controlled: `value` + `onValueChange`;
 * - uncontrolled, for a server-action `<form>`: `name` + `defaultValue`. The
 *   words post under `name` like a native textarea.
 *
 * Pass `label` and `hint`; never wrap it in a `<label>`.
 */
type Shared = Omit<DictationFieldProps, 'value' | 'onValueChange' | 'voice'> & {
  voice?: DictationFieldProps['voice'];
};
export type TextBoxProps =
  | (Shared & { value: string; onValueChange: (next: string) => void; defaultValue?: never })
  | (Shared & { defaultValue?: string; value?: never; onValueChange?: never });

const VOICE = { transcribeUrl: '/api/transcribe' } as const;

export function TextBox(props: TextBoxProps) {
  const { value, onValueChange, defaultValue, voice, ...rest } = props;
  const [own, setOwn] = useState(defaultValue ?? '');
  const controlled = value !== undefined;
  return (
    <DictationField
      {...rest}
      voice={voice ?? VOICE}
      value={controlled ? value : own}
      onValueChange={controlled ? onValueChange! : setOwn}
    />
  );
}
