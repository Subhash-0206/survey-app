package com.surveyapp.category;

import com.surveyapp.common.BusinessRuleException;
import com.surveyapp.common.ResourceNotFoundException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/categories")
@RequiredArgsConstructor
public class CategoryController {
    private final CategoryRepository repo;

    public record CategoryDto(Long id, String name, String description) {}

    public record CategoryRequest(@NotBlank @Size(max = 100) String name, @Size(max = 500) String description) {}

    private static CategoryDto dto(Category c) {
        return new CategoryDto(c.getId(), c.getName(), c.getDescription());
    }

    @GetMapping
    public List<CategoryDto> list() {
        return repo.findAllByOrderByNameAsc().stream().map(CategoryController::dto).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CategoryDto create(@Valid @RequestBody CategoryRequest req) {
        if (repo.existsByNameIgnoreCase(req.name().trim())) throw new BusinessRuleException("Category already exists");
        return dto(repo.save(new Category(req.name().trim(), req.description())));
    }

    @PutMapping("/{id}")
    @Transactional
    public CategoryDto update(@PathVariable Long id, @Valid @RequestBody CategoryRequest req) {
        Category c = repo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Category not found"));
        if (!c.getName().equalsIgnoreCase(req.name().trim()) && repo.existsByNameIgnoreCase(req.name().trim())) {
            throw new BusinessRuleException("Category already exists");
        }
        c.setName(req.name().trim());
        c.setDescription(req.description());
        return dto(c);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) throw new ResourceNotFoundException("Category not found");
        try {
            repo.deleteById(id);
            repo.flush();
        } catch (DataIntegrityViolationException e) {
            throw new BusinessRuleException("Category is used by surveys and cannot be deleted");
        }
        return ResponseEntity.noContent().build();
    }
}
