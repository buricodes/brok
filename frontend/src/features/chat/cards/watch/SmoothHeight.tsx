import { Component, createRef, type ReactNode } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { goToChatEnd, isAtChatEnd } from '../../chatPlace.ts';

const TIMING = { duration: 280, easing: 'cubic-bezier(.2,0,0,1)' };

interface SmoothHeightProps {
  changedBy: unknown;
  className: string;
  children: ReactNode;
}
interface Before {
  height: number;
  isAtEnd: boolean;
}

export class SmoothHeight extends Component<SmoothHeightProps> {
  box = createRef<HTMLDivElement>();

  override getSnapshotBeforeUpdate(before: SmoothHeightProps): Before | null {
    if (before.changedBy === this.props.changedBy || !this.box.current) return null;
    return { height: this.box.current.offsetHeight, isAtEnd: isAtChatEnd() };
  }

  override componentDidUpdate(_props: SmoothHeightProps, _state: unknown, before: Before | null) {
    const box = this.box.current;
    if (!before || !box) return;
    const steps = [before.height, box.offsetHeight];
    if (steps[0] !== steps[1] && !prefersLessMotion())
      box.animate(
        steps.map(height => ({ height: `${height}px`, overflow: 'hidden' })),
        TIMING,
      );
    if (before.isAtEnd) requestAnimationFrame(goToChatEnd);
  }

  override render() {
    return (
      <div ref={this.box} className={this.props.className}>
        {this.props.children}
      </div>
    );
  }
}
