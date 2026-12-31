import { Component, type ReactNode } from "react";
import { conversation } from "../voice/index.ts";

/** Ako ekran pukne, mikrofon ne sme da ostane uključen. */
export class Osigurac extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    void conversation.end();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="strana">
        <p className="greska" role="alert">
          Ova stranica je pukla. Ako je razgovor trajao, završen je i sačuvan.
        </p>
        <a href="./">Nazad na početnu</a>
      </main>
    );
  }
}
