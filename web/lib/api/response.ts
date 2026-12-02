import { NextResponse } from 'next/server';

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export function apiError(status: number, code: string, message: string) {
  return NextResponse.json<ApiErrorPayload>(
    { error: { code, message } },
    { status }
  );
}
