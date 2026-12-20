import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryEntity } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
  ) {}

  async listActive(): Promise<CategoryEntity[]> {
    return this.categoryRepo.find({
      where: { isActive: true },
      order: { id: 'ASC' },
    });
  }

  async findById(id: number): Promise<CategoryEntity | null> {
    return this.categoryRepo.findOneBy({ id });
  }

  private async findByName(name: string): Promise<CategoryEntity | null> {
    const normalized = name.trim().toLowerCase();
    return this.categoryRepo
      .createQueryBuilder('category')
      .where('LOWER(category.name) = :normalized', { normalized })
      .getOne();
  }

  async create(dto: CreateCategoryDto): Promise<CategoryEntity> {
    const existing = await this.findByName(dto.name);
    if (existing) {
      throw new ConflictException('Category name already exists');
    }

    const category = this.categoryRepo.create({
      name: dto.name,
      description: dto.description,
      isActive: true,
    });

    return this.categoryRepo.save(category);
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryEntity> {
    const hasChanges =
      dto.name !== undefined ||
      dto.description !== undefined ||
      dto.isActive !== undefined;

    if (!hasChanges) {
      throw new BadRequestException('Update body cannot be empty');
    }

    const category = await this.findById(id);
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    if (dto.name !== undefined) {
      const duplicate = await this.findByName(dto.name);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException('Category name already exists');
      }
      category.name = dto.name;
    }

    if (dto.description !== undefined) {
      category.description = dto.description;
    }

    if (dto.isActive !== undefined) {
      category.isActive = dto.isActive;
    }

    return this.categoryRepo.save(category);
  }

  async deactivate(id: number): Promise<CategoryEntity> {
    const category = await this.findById(id);
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    category.isActive = false;
    return this.categoryRepo.save(category);
  }
}
