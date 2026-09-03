"use client";

import React from "react";

type MonthSelectorProps = {
  selectedMonth: string;
};

export function MonthSelector({ selectedMonth }: MonthSelectorProps) {
  return (
    <form
      className="field"
      method="get"
      onChange={(event) => event.currentTarget.requestSubmit()}
    >
      <label htmlFor="overview-month">Month</label>
      <input
        id="overview-month"
        type="month"
        name="month"
        defaultValue={selectedMonth}
        aria-label="Choose month"
      />
      <noscript>
        <button className="button secondary" type="submit">View month</button>
      </noscript>
    </form>
  );
}
