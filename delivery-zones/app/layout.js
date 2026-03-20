import "./globals.css";

export const metadata = {
  title: "Delivery Zones",
  description: "Visualize delivery zones with driving time isochrones",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
