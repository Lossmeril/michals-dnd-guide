interface MainBoxProps {
  children: React.ReactNode;
}

/** Every page lies on a parchment sheet on the dark ground (.page-sheet in globals.scss) */
const MainBox: React.FC<MainBoxProps> = ({ children }) => (
  <div className="w-full max-w-7xl mx-auto min-h-screen px-3 py-4 sm:px-6 sm:py-8 print:p-0 print:min-h-0">
    <main className="page-sheet w-full text-left">{children}</main>
  </div>
);

export default MainBox;
