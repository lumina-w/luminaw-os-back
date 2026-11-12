'use client';

import { startTransition, useActionState, type FormEvent } from 'react';

import type { FormState } from '@/app/auth/actions';

/**
 * useActionState sin el reset automático de React 19 sobre `<form action>`:
 * si el server devuelve un error, lo que la persona escribió sigue ahí.
 */
export function useFormAction(action: (prev: FormState, formData: FormData) => Promise<FormState>) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  };
  return [state, onSubmit, pending] as const;
}
