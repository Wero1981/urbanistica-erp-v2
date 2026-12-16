export default function RdvUrbEditableTable({headers,children,label,className=""}) {
  return <div className={"min-h-0 flex-1 overflow-auto "+className}>
    <table aria-label={label} className="w-full border-separate border-spacing-0 whitespace-nowrap text-left tabular-nums
      [&_td]:h-8 [&_td]:border-b [&_td]:border-r [&_td]:border-border [&_td]:px-2 [&_tr:hover]:bg-blue-50">
      <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
        <tr>{headers.map(name=><th key={name} className="h-8 border-b border-r border-border px-2 font-medium">{name}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}
