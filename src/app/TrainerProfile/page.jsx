import React, { Suspense } from "react";
import TrainerProfileClient from "./TrainerProfileClient";

export default function Page() {
  return (
    <Suspense fallback={<div />}>
      <TrainerProfileClient />
    </Suspense>
  );
}