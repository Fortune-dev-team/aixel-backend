import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { ListKnowledgeSourceQueryDto } from './list-knowledge-source-query.dto';

describe('ListKnowledgeSourceQueryDto', () => {
  it('converts pagination query strings to positive integers', async () => {
    const query = plainToInstance(ListKnowledgeSourceQueryDto, {
      page: '1',
      limit: '100',
    });

    await expect(validate(query)).resolves.toHaveLength(0);
    expect(query.page).toBe(1);
    expect(query.limit).toBe(100);
  });

  it('rejects pagination values below one', async () => {
    const query = plainToInstance(ListKnowledgeSourceQueryDto, {
      page: '0',
      limit: '0',
    });

    const errors = await validate(query);

    expect(errors.map(({ property }) => property)).toEqual(['page', 'limit']);
  });
});
