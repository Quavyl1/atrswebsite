import React from 'react';
import { PortableText } from '@portabletext/react';

export default function PortableBody({ value }: { value: any }) {
  if (!value) return null;
  return (
    <div className="prose">
      <PortableText value={value} />
    </div>
  );
}
