import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CarEdit } from './car-edit';

describe('CarEdit', () => {
  let component: CarEdit;
  let fixture: ComponentFixture<CarEdit>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarEdit],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CarEdit);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
