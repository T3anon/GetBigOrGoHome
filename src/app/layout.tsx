import './globals.css';
import type { Metadata } from 'next';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'Get Big or Go Home - Gym & Fitness Planner',
  description: 'Customizable block workout system with interactive month/week/day calendar, drag-and-drop planning, and workout tracking.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 min-h-screen flex flex-col antialiased selection:bg-red-600 selection:text-white">
        <AuthProvider>
          <Navbar />
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {children}
          </main>
          <footer className="border-t border-zinc-800/80 bg-zinc-950 py-6 text-center text-xs text-zinc-500">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="font-semibold text-zinc-400">
                GET BIG OR GO HOME &copy; {new Date().getFullYear()} • Train Hard, Lift Heavy.
              </p>
              <p className="text-zinc-500">
                Gym Block System • Interactive Calendar • Dropdown Workout Logger
              </p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
