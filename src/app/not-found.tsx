import { SearchX } from 'lucide-react';
import { LinkButton } from '@/components/common/Button';
import { EmptyState } from '@/components/common/Display';

export default function NotFound() { return <EmptyState icon={SearchX} title="Page not found" message="The link may be old or mistyped." action={<LinkButton href="/">Go to dashboard</LinkButton>} />; }
