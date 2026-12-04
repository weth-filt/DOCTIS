import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ModelPrediction from './ModelPrediction';

test('renders the actual model classification with a separate heading', () => {
  render(<ModelPrediction health={{predictionStatus:'available',predictionSource:'gaussian-naive-bayes',predictionModelVersion:'gnb-fixture',prediction:'Nhãn minh họa',glucose:110,risk:'Cao',predictionWarnings:['Ngoài khoảng huấn luyện']}} />);
  expect(screen.getByText('Nhãn minh họa')).toBeInTheDocument();
  expect(screen.getByText('Ngoài khoảng huấn luyện')).toBeInTheDocument();
  expect(screen.queryByText('Cao')).not.toBeInTheDocument();
});

test('does not present a legacy classification without versioned units as available', () => {
  render(<ModelPrediction health={{predictionStatus:'available',prediction:'2',glucose:110}} />);
  expect(screen.queryByText('2')).not.toBeInTheDocument();
  expect(screen.getByText(/chưa có kết quả từ mô hình/)).toBeInTheDocument();
});

test('explains a missing feature without inventing an assessment', () => {
  render(<ModelPrediction health={{predictionStatus:'insufficient_data',glucose:null}} />);
  expect(screen.getByText(/Cần lưu một lần đo/)).toBeInTheDocument();
});

test('explains a non-OGTT measurement without displaying a model diagnosis', () => {
  render(<ModelPrediction health={{predictionStatus:'unsupported_context',glucose:110,glucoseContext:'fasting'}} />);
  expect(screen.getByText(/loại số đo hiện tại không phù hợp/)).toBeInTheDocument();
  expect(screen.queryByText(/Dương tính/)).not.toBeInTheDocument();
});
