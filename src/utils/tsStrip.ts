// Lightweight browser-side TypeScript type-stripper for running TS snippets & files
// inside Kod Lab without heavy external compiler bundles.

export function stripTypeScriptTypes(source: string): string {
  let code = source;

  // Remove `import type ...` lines
  code = code.replace(/^\s*import\s+type\s+[\s\S]*?;?\s*$/gm, '');

  // Remove `export interface ... { ... }` and `interface ... { ... }` blocks (single-level balanced braces)
  code = code.replace(
    /^\s*(?:export\s+)?interface\s+[A-Za-z_$][\w$]*(?:<[^>{]*>)?(?:\s+extends\s+[^{]+)?\s*\{[^}]*\}\s*;?/gm,
    ''
  );

  // Remove `type Foo = ...;` aliases
  code = code.replace(
    /^\s*(?:export\s+)?type\s+[A-Za-z_$][\w$]*(?:<[^>=]*>)?\s*=\s*[^;\n]+;?\s*$/gm,
    ''
  );

  // Strip `as const` and `as TypeName` assertions
  code = code.replace(
    /\s+as\s+(?:const|[A-Za-z_$][\w$.<>[\]\s|&]*)(?=[,);\]\n}])/g,
    ''
  );

  // Strip generic type arguments on function declarations: `function foo<T>(...)`
  code = code.replace(
    /\b(function\s+[A-Za-z_$][\w$]*)\s*<[^>()]+>(\s*\()/g,
    '$1$2'
  );

  // Strip return type annotations on functions/arrows: `): Promise<string> {` or `): number =>`
  code = code.replace(
    /\)\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s{}?:,]*(?=\s*(?:\{|=>))/g,
    ')'
  );

  // Strip parameter & variable type annotations: `(a: number, b?: string)` or `const x: number = 1`
  code = code.replace(
    /([(\[,]\s*(?:readonly\s+|public\s+|private\s+|protected\s+)?(?:\.\.\.)?[A-Za-z_$][\w$]*)\??\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s{}]*?(?=\s*[,)=])/g,
    '$1'
  );
  code = code.replace(
    /\b(const|let|var)\s+([A-Za-z_$][\w$]*)\s*:\s*[A-Za-z_$][\w$.<>[\]|&\s{}]*?(?=\s*=)/g,
    '$1 $2'
  );

  // Strip class field modifiers
  code = code.replace(/\b(?:public|private|protected|readonly)\s+/g, '');

  // Strip non-null assertions `foo!.bar`
  code = code.replace(/([A-Za-z0-9_$\])]+)\!(?=\.|\[|\(|;|\s|$)/g, '$1');

  return code;
}
