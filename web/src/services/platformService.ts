import { resourceService, type ApiRecord } from './resourceService';

// The API caps each page at 100. Follow pagination so totals and filters use all records.
export async function allPlatformRecords<T extends ApiRecord>(resource: string): Promise<T[]> {
  const first = await resourceService.list<T>(resource, 1, 100);
  const records = [...first.data];
  for (let page = 2; page <= first.pagination.pages; page++) {
    records.push(...(await resourceService.list<T>(resource, page, 100)).data);
  }
  return records;
}

