import 'server-only';
import { cookies } from 'next/headers';

export const CHOICE = 'portal_choice';
export const VISITOR = 'portal_visitor';
export type Choice = 'yes' | 'no' | null;

/** Whether this visitor allowed counting. Until they tap Accept, nothing is counted. */
export async function myChoice(): Promise<Choice> {
  const value = (await cookies()).get(CHOICE)?.value;
  return value === 'yes' || value === 'no' ? value : null;
}
