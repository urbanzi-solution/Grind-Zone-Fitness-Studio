import React, { Suspense } from "react";
import MemberProfileClient from "./MemberProfileClient";

export default function Page() {
  return (
    <Suspense fallback={<div /> }>
      <MemberProfileClient />
    </Suspense>
  );
}