import { Component, type PropsWithChildren } from 'react';
import { StoppedScreen } from './StoppedScreen.tsx';

interface PartProps extends PropsWithChildren {
  name: string;
  onStopped?: () => void;
}

export class Part extends Component<PartProps, { isStopped: boolean }> {
  override state = { isStopped: false };

  static getDerivedStateFromError = () => ({ isStopped: true });

  override componentDidCatch(problem: unknown) {
    console.error(`${this.props.name} stopped working`, problem);
    this.props.onStopped?.();
  }

  override render() {
    if (!this.state.isStopped) return this.props.children;
    if (this.props.onStopped) return null;
    return <StoppedScreen onAgain={() => this.setState({ isStopped: false })} />;
  }
}
