const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
};

export function Card({
  children,
  padding = "md",
  className = "",
  ...props
}) {
  return (
    <div
      className={`bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[12px] ${paddingClasses[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
