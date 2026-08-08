import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { App } from "../frontend";

describe("App", () => {
  test("shows the title and menu on first load", () => {
    render(<App />);
    expect(screen.getByText("Pond Strider")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  test("shows the control instructions", () => {
    render(<App />);
    expect(
      screen.getByText(/WASD \/ arrow keys to skate/i),
    ).toBeInTheDocument();
  });

  test("clicking Start hides the menu and shows the HUD", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(
      screen.queryByRole("button", { name: "Start" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Score")).toBeInTheDocument();
    expect(screen.getByText("Level")).toBeInTheDocument();
  });
});
