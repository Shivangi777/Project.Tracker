import type { Metadata } from 'next';
import { BoardView } from '@/components/board-view';

export const metadata: Metadata = { title: 'Board' };
export default function Page() {
  return <BoardView />;
}
