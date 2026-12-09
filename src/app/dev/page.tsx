import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  AUTH_SESSION_COOKIE_NAME,
  resolveAuthSecret,
  verifyPortalSessionToken,
} from '@/lib/auth/portalAuth';
import { DeveloperPortalClient } from '@/components/dev/DeveloperPortalClient';

export const dynamic = 'force-dynamic';

export default async function DeveloperPortalPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_SESSION_COOKIE_NAME)?.value;
  const session = verifyPortalSessionToken(token, resolveAuthSecret());

  if (!session || session.role !== 'developer' || !session.devUnlocked) {
    redirect('/login?tab=developer');
  }

  return <DeveloperPortalClient />;
}
