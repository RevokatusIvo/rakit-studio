import "./globals.css";
export const metadata = {
  title: "Rakit — Your next project starts here",
  description:
    "Workspace open source untuk merancang dan mengerjakan proyek website freelance dengan model AI pilihanmu.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
