interface MainBoxProps {
  children: React.ReactNode;
}

/** The page next to the sidebar. A page that brings its own ground (the play view) marks its root .full-bleed and gets no padding. */
const MainBox: React.FC<MainBoxProps> = ({ children }) => (
  <main className="w-full min-w-0 flex-1 px-3 py-3 sm:px-4 lg:pr-6 lg:pb-6 has-[.full-bleed]:p-0 print:p-0">
    <div className="mx-auto w-full max-w-7xl has-[>.full-bleed]:max-w-none">{children}</div>
  </main>
);

export default MainBox;
