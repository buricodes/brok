import { Component, type ReactNode } from 'react';
import type { Arrivals } from '@/components/formattedText/Arrivals.ts';
import { goToChatEnd, isAtChatEnd, scroller } from '../chatPlace.ts';

interface KeepPlaceProps {
  arrivals: Arrivals;
  visit: number;
  firstRow: string;
  onOpened: () => void;
  onDrawn: () => void;
  children: ReactNode;
}

interface Place {
  isAtEnd: boolean;
  height: number;
}

export class KeepPlace extends Component<KeepPlaceProps> {
  override componentDidMount() {
    this.open();
  }

  override getSnapshotBeforeUpdate(before: KeepPlaceProps): Place {
    const { arrivals, visit } = this.props;
    arrivals.isQuiet = before.visit !== visit || this.hasEarlierRows(before);
    return { isAtEnd: isAtChatEnd(), height: scroller()?.scrollHeight ?? 0 };
  }

  override componentDidUpdate(before: KeepPlaceProps, _state: unknown, place: Place) {
    if (before.visit !== this.props.visit) return this.open();
    this.props.onDrawn();
    const chat = scroller();
    if (!chat) return;
    if (this.hasEarlierRows(before)) chat.scrollTop = chat.scrollHeight - place.height;
    else if (place.isAtEnd) goToChatEnd();
  }

  hasEarlierRows = ({ firstRow }: KeepPlaceProps) => !!firstRow && firstRow !== this.props.firstRow;

  open() {
    this.props.onDrawn();
    this.props.onOpened();
  }

  override render() {
    return this.props.children;
  }
}
