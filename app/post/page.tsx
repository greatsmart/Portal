import type { Metadata } from 'next';
import { PostChoices } from '@/components/post-choices';

export const metadata: Metadata = { title: 'Post' };

export default function ChoosePost() {
  return <div className="narrow page"><h1>What would you like to post?</h1><h2 className="sr">Choose one</h2><PostChoices /></div>;
}
