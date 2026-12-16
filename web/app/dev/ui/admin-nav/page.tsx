import { notFound } from 'next/navigation';
import AdminNavDemo from './AdminNavDemo';

export const metadata = { title: 'Admin Side Navigation (dev)' };

/** Dev-only preview of AdminSideNav in both themes. Hidden in production builds unless ENABLE_DEV_UI=true. */
export default function DevAdminNavPage() {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEV_UI !== 'true') notFound();
  return <AdminNavDemo />;
}
