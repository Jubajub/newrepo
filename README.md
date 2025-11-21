# newrepo
# Data Analysis

## Script

### Key Features:

1. First, it sets up the necessary libraries and helper functions to process the data
2. It counts and analyzes:
    - Total normal X-rays vs. pneumonia across all sets
    - Total viral pneumonia vs. bacterial pneumonia across all sets
    - Breakdowns for test, train, and validation sets
3. The notebook creates several visualizations:
    - Bar charts showing the distribution of normal vs. pneumonia cases
    - Bar charts showing the distribution of viral vs. bacterial pneumonia
    - Pie charts for overall distributions
    - A combined visualization showing all distributions together
    - Sample images from each category (normal, viral pneumonia, bacterial pneumonia)
4. Provide detailed breakdowns of grayscale vs. color X-rays:
    - Overall counts and percentages
    - By category (NORMAL, PNEUMONIA, Viral, Bacterial)
    - By dataset split (train, test, validation)
    - By image properties (dimensions, channels)
5. It also provides additional statistics like class imbalance analysis and detailed counts for each dataset split
### How to Use This Script:

1. Adjust the `DATA_DIR` variable to point to the chest X-ray dataset location
2. The expected folder structure should be:
    
    ```
    chest_xray/
    ├── train/
    │   ├── NORMAL/
    │   └── PNEUMONIA/
    ├── test/
    │   ├── NORMAL/
    │   └── PNEUMONIA/
    └── val/
        ├── NORMAL/
        └── PNEUMONIA/
    ```
    
3. The filenames for pneumonia images should include "virus" or "bacteria" to distinguish between viral and bacterial pneumonia

### Here's what the analysis will provide:

1. A comprehensive analysis of the pneumonia X-ray dataset showing:
    - Distribution of normal vs. pneumonia cases
    - Distribution of viral vs. bacterial pneumonia cases
    - Breakdowns by dataset split (train/test/validation)
2. A detailed color vs. grayscale analysis showing:
    - Exactly how many images are grayscale vs. color in the entire dataset
    - A breakdown by category (normal, pneumonia, viral, bacterial)
    - A breakdown by dataset split (train/test/val)
    - Image dimensions and channel information
3. Multiple visualizations including:
    - Pie charts showing overall distributions
    - Bar charts showing distributions by category and set
    - Visualizations of image characteristics

This will give a valuable insights for preprocessing the data before training models.

---

## Result

### Dataset Composition

- **Total dataset size**: 5,856 images
- **Distribution**: 1,583 normal X-rays (27%) vs. 4,273 pneumonia X-rays (73%)
- **Pneumonia types**: 1,493 viral pneumonia (35%) vs. 2,780 bacterial pneumonia (65%)

### Dataset Splits

- **Train set**: 5,216 images (89% of total)
    - 1,341 normal (26%) / 3,875 pneumonia (74%)
    - Pneumonia: 1,345 viral (35%) / 2,530 bacterial (65%)
- **Test set**: 624 images (11% of total)
    - 234 normal (38%) / 390 pneumonia (62%)
    - Pneumonia: 148 viral (38%) / 242 bacterial (62%)
- **Validation set**: Only 16 images (very small)
    - 8 normal (50%) / 8 pneumonia (50%)
    - All 8 pneumonia images are bacterial (100%)

### Image Properties

- **Grayscale/Color**: 100% of images are grayscale (excellent!)
- **Channels**: Most images (5,573 or 95%) have 1 channel, while 283 images (5%) have 3 channels
- **Shapes**: Very diverse image dimensions with no single dominant size

### Key Observations

1. **Class Imbalance**: There's a significant imbalance with pneumonia cases outnumbering normal cases by 2.7:1. This will require techniques like class weighting, oversampling, or data augmentation.
2. **Pneumonia Type Imbalance**: Bacterial pneumonia cases outnumber viral cases by 1.86:1.
3. **Small Validation Set**: The validation set is extremely small (16 images) and doesn't contain any viral pneumonia cases.
4. **Channel Inconsistency**: While all images are grayscale, 5% have 3 channels (RGB format) even though they appear grayscale. We convert all images to a consistent 1-channel format before training.
5. **Image Size Variation**: There's significant variation in image dimensions. We'll need to resize or crop all images to a standard size for training.


The dataset looks clean overall (all grayscale, proper labeling), which is a good foundation for building the pneumonia detection models!
