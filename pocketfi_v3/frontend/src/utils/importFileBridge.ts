/** Pass a file from Import page UI into the transaction import wizard host. */
let stagedFile: File | null = null

export function stageTransactionImportFile(file: File) {
  stagedFile = file
}

export function consumeStagedTransactionImportFile(): File | null {
  const f = stagedFile
  stagedFile = null
  return f
}
