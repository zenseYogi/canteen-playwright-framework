import { expect, Frame, Locator, Page } from '@playwright/test';

export class TableHelper {
  // Pass the Frame that hosts the grid when it lives inside an iframe.
  constructor(private readonly page: Page | Frame) {}

  







// async getColumnValueForRow(
//   searchColumn: string,
//   searchValue: string,
//   targetColumn: string,
// ): Promise<string> {

//   const row = await this.getRowByColumnValue(
//     searchColumn,
//     searchValue,
//   );

//   const targetColumnIndex =
//     await this.getColumnIndex(targetColumn);

//   return (
//     (await row
//       .locator('.slick-cell')
//       .nth(targetColumnIndex)
//       .textContent({ timeout: 10_000 }))
//       ?.replace(/[\s\u00a0]+/g, ' ')
//       .trim() ?? ''
//   );
// }

// async getRowByColumnValue(
//   searchColumn: string,
//   searchValue: string,
// ): Promise<Locator> {

//   const columnIndex = await this.getColumnIndex(searchColumn);

//   const rows = this.page.locator('.slick-row:has(.slick-cell)');
//   const expected = searchValue.trim();
//   let seen: string[] = [];

//   // SlickGrid renders rows asynchronously, so retry until the value shows up.
//   for (let attempt = 0; attempt < 20; attempt++) {
//     seen = [];
//     const rowCount = await rows.count();

//     for (let i = 0; i < rowCount; i++) {
//       const row = rows.nth(i);
//       const cells = row.locator('.slick-cell');
//       if ((await cells.count()) <= columnIndex) continue;

//       const value = (
//         (await cells.nth(columnIndex).textContent({ timeout: 2_000 }).catch(() => '')) ?? ''
//       ).replace(/[\s\u00a0]+/g, ' ').trim();
//       seen.push(value);

//       if (value === expected) {
//         return row;
//       }
//     }
//     await this.page.waitForTimeout(1_000);
//   }

//   throw new Error(
//     `Row not found where ${searchColumn}='${searchValue}'. Values seen: [${seen.slice(0, 20).join(' | ')}]`
//   );
// }


// async getColumnIndex(headerName: string): Promise<number> {
//   const headers = this.page.locator('.slick-header-column');
//   await headers.first().waitFor({ state: 'attached', timeout: 30_000 });

//   // The leading checkbox header has no text and has no matching text cell in the data rows,
//   // so the index is counted among text headers within the same header pane.
//   const { index, seen } = await headers.evaluateAll((els, name) => {
//     const norm = (s: string | null) => (s ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
//     const labels: string[] = [];
//     let found = -1;
//     for (const el of els) {
//       const text = norm(el.textContent);
//       labels.push(text);
//       if (found === -1 && text.toLowerCase() === name.toLowerCase()) {
//         const siblings = Array.from(el.parentElement?.children ?? []).filter(
//           (c: typeof el) => c.classList.contains('slick-header-column') && norm(c.textContent) !== '',
//         );
//         found = siblings.indexOf(el);
//       }
//     }
//     return { index: found, seen: labels };
//   }, headerName);

//   if (index < 0) {
//     throw new Error(`Column '${headerName}' not found. Headers found: [${seen.join(' | ')}]`);
//   }
//   return index;
// }











async getColumnIndex(headerName: string): Promise<number> {
  const headers = this.page.locator(
    '#orderSearchGrid .slick-pane-top.slick-pane-right .slick-header-column'
  );

  await headers.first().waitFor({ state: 'visible', timeout: 30_000 });

  const count = await headers.count();

  for (let i = 0; i < count; i++) {
    const text = (
      await headers.nth(i).locator('.slick-column-name').textContent()
    )?.replace(/[\s\u00a0]+/g, ' ').trim() || '';

    if (text.toLowerCase() === headerName.toLowerCase()) {
      return i;
    }
  }

  const availableHeaders: string[] = [];

  for (let i = 0; i < count; i++) {
    availableHeaders.push(
      (
        await headers.nth(i).locator('.slick-column-name').textContent()
      )?.trim() || ''
    );
  }

  throw new Error(
    `Column '${headerName}' not found. Headers found: [${availableHeaders.join(' | ')}]`
  );
}


async getRowByColumnValue(
  searchColumn: string,
  searchValue: string,
): Promise<Locator> {

  const columnIndex = await this.getColumnIndex(searchColumn);

  const rows = this.page.locator(
    '#orderSearchGrid .slick-pane-top.slick-pane-right .slick-row'
  );

  const expected = searchValue.trim();

  let seen: string[] = [];

  for (let attempt = 0; attempt < 20; attempt++) {

    const rowCount = await rows.count();
    seen = [];

    for (let rowIndex = 0; rowIndex < rowCount; rowIndex++) {

      const row = rows.nth(rowIndex);

      const cells = row.locator('.slick-cell');

      if ((await cells.count()) <= columnIndex) {
        continue;
      }

      const value = (
        await cells
          .nth(columnIndex)
          .textContent()
      )?.replace(/[\s\u00a0]+/g, ' ')
        .trim() || '';

      seen.push(value);

      if (value === expected) {
        return row;
      }
    }

    await this.page.waitForTimeout(1000);
  }

  throw new Error(
    `Row not found where ${searchColumn}='${searchValue}'. Values seen: [${seen.join(' | ')}]`
  );
}


async getColumnValueForRow(
  searchColumn: string,
  searchValue: string,
  targetColumn: string,
): Promise<string> {

  const row = await this.getRowByColumnValue(
    searchColumn,
    searchValue,
  );

  const targetColumnIndex =
    await this.getColumnIndex(targetColumn);

  return (
    await row
      .locator('.slick-cell')
      .nth(targetColumnIndex)
      .textContent()
  )?.replace(/[\s\u00a0]+/g, ' ')
    .trim() || '';
}




}