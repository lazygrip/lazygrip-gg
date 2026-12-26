// Whether the post form and the update form decode a pasted string on their own:
// a GRIP-EMS export or a GRIP Forge export. /api/decode-grip reads each of them.
export function isAutoDecodedExport(text: string): boolean {
  return /^!(GRIP1|EMS1|FRG1)!/i.test(text)
}
