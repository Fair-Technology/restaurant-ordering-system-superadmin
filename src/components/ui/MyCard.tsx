interface MyCardProps {
  children: React.ReactNode;
  className?: string;
  id?: string;
}

/** Flat white card with a thin neutral border. */
export function MyCard({ children, className = '', id }: MyCardProps) {
  return (
    <div id={id} className={`overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
      {children}
    </div>
  );
}
