const PATHS = {
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  sheets: 'M8 3h11v14H8zM5 7v14h11',
  film: 'M3 5h18v14H3zM10 9l5 3-5 3z',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  check: 'M5 13l4 4L19 7',
};

export default function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
