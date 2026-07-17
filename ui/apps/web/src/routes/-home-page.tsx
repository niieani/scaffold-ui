import type { JSX } from "react";

export function HomePage(): JSX.Element {
  return (
    <main className="grid min-h-screen place-items-center p-8">
      <section className="max-w-xl text-center">
        <p className="text-sm font-medium tracking-widest text-neutral-500 uppercase">Ready</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Start building.</h1>
        <p className="mt-4 text-lg text-neutral-600 dark:text-neutral-300">
          Replace this route with your project.
        </p>
      </section>
    </main>
  );
}
