// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MonthSelector } from "./month-selector";

describe("MonthSelector", () => {
  afterEach(() => vi.restoreAllMocks());

  it("submits the selected month when it changes", () => {
    const requestSubmit = vi
      .spyOn(HTMLFormElement.prototype, "requestSubmit")
      .mockImplementation(() => undefined);

    render(<MonthSelector selectedMonth="2026-08" />);

    const input = screen.getByLabelText("Choose month");
    expect(input).toHaveProperty("value", "2026-08");

    fireEvent.change(input, { target: { value: "2026-07" } });

    expect(requestSubmit).toHaveBeenCalledOnce();
  });
});
