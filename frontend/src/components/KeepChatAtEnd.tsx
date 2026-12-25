import { Component, type ReactNode } from 'react';

interface KeepChatAtEndProps {
  within: number;
  children: ReactNode;
}

const scroller = () => document.getElementById('chat');

export class KeepChatAtEnd extends Component<KeepChatAtEndProps> {
  override getSnapshotBeforeUpdate() {
    const chat = scroller();
    return !!chat && chat.scrollHeight - chat.scrollTop - chat.clientHeight < this.props.within;
  }

  override componentDidUpdate(_props: unknown, _state: unknown, wasAtEnd: boolean) {
    const chat = scroller();
    if (chat && wasAtEnd) chat.scrollTop = chat.scrollHeight;
  }

  override render() {
    return this.props.children;
  }
}
