function Icon({ path, label }: { path: string; label?: string }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" role={label && "img"} aria-label={label} aria-hidden={!label}>
      <path d={path} />
    </svg>
  );
}

export const PlusIcon = () => <Icon path="M12 5v14M5 12h14" />;
export const PreviousIcon = () => <Icon path="m15 5-7 7 7 7" />;
export const NextIcon = () => <Icon path="m9 5 7 7-7 7" />;
export const CloseIcon = () => <Icon path="M6 6l12 12M18 6 6 18" />;
export const LockIcon = ({ label }: { label: string }) => (
  <Icon path="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" label={label} />
);
