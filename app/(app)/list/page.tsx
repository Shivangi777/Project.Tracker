import type { Metadata } from 'next';
import { ListView } from '@/components/list-view';

export const metadata: Metadata = { title: 'List' };
export default function Page() {
  return <ListView />;
}
