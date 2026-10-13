"use client";

import { useId, type InputHTMLAttributes } from "react";
import directory from "../../lib/data/shalom-agencies.json";

/** Native suggestions preserve keyboard/mobile support and allow manual entries. */
export default function ShalomAgencyInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const listId = useId();
  return <>
    <input placeholder="Busca agencia, distrito o departamento" minLength={3} maxLength={160} {...props} list={listId} autoComplete="off" />
    <datalist id={listId}>
      {directory.agencies.map(agency => <option
        key={agency.id}
        value={`${agency.name} · ${agency.location}`.slice(0, 160)}
        label={agency.address}
      />)}
    </datalist>
  </>;
}
