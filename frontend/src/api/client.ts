import type { Ambassador } from "../types/ambassador";
import { MOCK_AMBASSADORS } from "../mocks/ambassadors";

export async function fetchAmbassadors(): Promise<Ambassador[]> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  return MOCK_AMBASSADORS;
}
