import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { CategoryRecord, FixFlowStore } from '../storage/storage.interface';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  listActive(): CategoryRecord[] {
    return this.store.getCategories().filter((category) => category.isActive);
  }

  create(dto: CreateCategoryDto): CategoryRecord {
    const existing = this.store.findCategoryByName(dto.name);
    if (existing) {
      throw new ConflictException('Category name already exists');
    }

    return this.store.createCategory({
      name: dto.name,
      description: dto.description,
      isActive: true,
    });
  }

  update(id: number, dto: UpdateCategoryDto): CategoryRecord {
    const hasChanges =
      dto.name !== undefined || dto.description !== undefined || dto.isActive !== undefined;
    if (!hasChanges) {
      throw new BadRequestException('Update body cannot be empty');
    }

    const existing = this.store.findCategoryById(id);
    if (!existing) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    if (dto.name !== undefined) {
      const duplicate = this.store.findCategoryByName(dto.name);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('Category name already exists');
      }
    }

    const updated = this.store.updateCategory(id, dto);
    return updated!;
  }
}
