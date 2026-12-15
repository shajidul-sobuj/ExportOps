import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';

export default function WorkspaceNotFound() {
  return (
    <Card className="mx-auto my-8 max-w-lg">
      <EmptyState
        icon={FileQuestion}
        title="We could not find that"
        description="It may have been deleted, or it belongs to another company. Check the link, or switch company from the menu at the top left."
        action={
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-sm font-semibold text-brand-fg hover:bg-brand-hover"
          >
            Go to dashboard
          </Link>
        }
      />
    </Card>
  );
}
