import { Component, type ReactNode } from 'react';
import { goToChatEnd, isAtChatEnd } from '../../chatPlace.ts';

interface StayAtEndProps {
  changedBy: string;
  children: ReactNode;
}

export class StayAtEnd extends Component<StayAtEndProps> {
  override getSnapshotBeforeUpdate(before: StayAtEndProps) {
    return before.changedBy !== this.props.changedBy && isAtChatEnd();
  }

  override componentDidUpdate(_props: StayAtEndProps, _state: unknown, wasAtEnd: boolean) {
    if (wasAtEnd) goToChatEnd();
  }

  override render() {
    return this.props.children;
  }
}
