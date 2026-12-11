export interface ReaderRightPanelProps {
  bookId: number;
  chapterNumber: number;
}

export function ReaderRightPanel(_props: ReaderRightPanelProps) {
  void _props;
  return (
    <div className="flex flex-col h-full max-w-64 shrink-0 overflow-y-auto scrollbar-none py-6 px-2 gap-4 ">
    </div>
  );
}
