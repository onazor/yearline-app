export const ErrorText = ({ children }: { children: string }) => children && <p role="alert" className="mt-2 text-sm text-signal-error">{children}</p>;
