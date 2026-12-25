interface IconProps {
  size: number;
  line: string;
  width?: number;
}

const Icon = ({ size, line, width = 1.6 }: IconProps) => (
  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
    <path
      d={line}
      stroke="currentColor"
      strokeWidth={width}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
export const OpenIcon = () => <Icon size={12} line="M4.5 2H10v5.5M10 2 3 9" />;
export const CloseIcon = () => <Icon size={10} line="M2 2l6 6M8 2l-6 6" />;
export const BackIcon = () => <Icon size={12} line="M7.5 2.5L4 6l3.5 3.5" width={1.7} />;
